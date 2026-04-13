// Copyright (C) 2021, Zent Cash Foundation
//
// Please see the included LICENSE file for more information.

import React from 'react';

import { validateAddresses, validatePaymentID } from 'turtlecoin-wallet-backend';

import {
    View, Text, ScrollView, TouchableOpacity,
} from 'react-native';

import { Input, Button } from 'react-native-elements';

import FontAwesome from 'react-native-vector-icons/FontAwesome5';

import Config from './Config';

import { Styles } from './Styles';
import { Globals } from './Globals';
import { Hr, BottomButton } from './SharedComponents';
import { toastPopUp, validAmount } from './Utilities';
import { toAtomic, fromAtomic } from './Fee';

export class QuickPayScreen extends React.Component {
    static navigationOptions = ({ screenProps }) => ({
        title: 'Quick Pay',
        headerTitleStyle: {
            fontWeight: 'bold',
            color: screenProps.theme.primaryColour,
        },
        headerTransparent: true,
        headerTintColor: screenProps.theme.primaryColour,
        tabBarOptions: {
            activeBackgroundColor: screenProps.theme.backgroundColour,
            inactiveBackgroundColor: screenProps.theme.backgroundColour,
            activeTintColor: screenProps.theme.primaryColour,
            inactiveTintColor: screenProps.theme.slightlyMoreVisibleColour,
        }
    });

    constructor(props) {
        super(props);

        this.state = {
            address: '',
            paymentID: '',
            amount: '',
            addressError: '',
            paymentIDError: '',
            amountError: '',
            unlockedBalance: 0,
            continueEnabled: false,
        };

        this.updateBalance();
    }

    async updateBalance() {
        const [unlockedBalance, lockedBalance] = await Globals.wallet.getBalance();
        this.setState({
            unlockedBalance,
        });
    }

    handleAddressChange = (text) => {
        this.setState({
            address: text,
            addressError: ''
        }, () => this.validateAll());
    }

    handlePaymentIDChange = (text) => {
        this.setState({
            paymentID: text,
            paymentIDError: ''
        }, () => this.validateAll());
    }

    handleAmountChange = (text) => {
        this.setState({
            amount: text,
            amountError: ''
        }, () => this.validateAll());
    }

    validateAll = () => {
        let isValid = true;
        const errors = {};

        // Validar dirección
        if (!this.state.address.trim()) {
            errors.addressError = 'Address is required';
            isValid = false;
        } else {
            const addressError = validateAddresses([this.state.address], true, Config);
            if (addressError.validAddresses.length === 0) {
                errors.addressError = 'Invalid address format';
                isValid = false;
            }
        }

        // Validar Payment ID solo si no está vacío
        if (this.state.paymentID.trim()) {
            const paymentIDError = validatePaymentID(this.state.paymentID);
            if (paymentIDError) {
                errors.paymentIDError = 'Invalid Payment ID format';
                isValid = false;
            }
        }

        // Validar amount
        if (this.state.amount.trim()) {
            const [valid, error] = validAmount(this.state.amount, this.state.unlockedBalance);
            if (!valid) {
                errors.amountError = error;
                isValid = false;
            }
        } else {
            errors.amountError = 'Amount is required';
            isValid = false;
        }

        this.setState({
            ...errors,
            continueEnabled: isValid
        });

        return isValid;
    }

    handleSendPayment = () => {
        if (!this.validateAll()) {
            return;
        }

        // Crear objeto payee temporal para mantener coherencia con el flujo existente
        const tempPayee = {
            nickname: this.state.address.substring(0, 10) + '...', // Mostrar primeros 10 caracteres
            address: this.state.address,
            paymentID: this.state.paymentID || '',
        };

        // Convertir amount a atomic units
        const amountAtomic = Math.floor(toAtomic(Number(this.state.amount.replace(/,/g, ''))));

        // Navegar directamente a ConfirmScreen
        this.props.navigation.navigate('Confirm', {
            payee: tempPayee,
            amount: amountAtomic,
            sendAll: false,
        });
    }

    render() {
        return (
            <View style={{ flex: 1, backgroundColor: this.props.screenProps.theme.backgroundColour }}>
                <ScrollView
                    style={{
                        flex: 1,
                        marginTop: 60,
                    }}
                    scrollEnabled={true}
                    contentInset={{ bottom: 100 }}
                >
                    <View style={{ marginTop: 10 }}>
                        <Text style={{
                            fontSize: 18,
                            color: this.props.screenProps.theme.primaryColour,
                            fontWeight: 'bold',
                            marginLeft: 20,
                            marginBottom: 10,
                        }}>
                            Send payment to a new address
                        </Text>

                        <Text style={{
                            fontSize: 14,
                            color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            marginLeft: 20,
                            marginRight: 20,
                            marginBottom: 20,
                        }}>
                            Enter the recipient's address, amount, and optional Payment ID. This address will not be saved to your contact list.
                        </Text>

                        <Hr />

                        {/* Balance Display */}
                        <View style={{ marginLeft: 20, marginRight: 20, marginBottom: 15 }}>
                            <Text style={{
                                fontSize: 14,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}>
                                Available Balance: {fromAtomic(this.state.unlockedBalance)} {Config.ticker}
                            </Text>
                        </View>

                        {/* Address Input */}
                        <Input
                            containerStyle={{
                                width: '90%',
                                marginLeft: 20,
                                marginBottom: 15,
                            }}
                            inputContainerStyle={{
                                borderColor: this.state.addressError 
                                    ? this.props.screenProps.theme.noticeColour
                                    : this.props.screenProps.theme.notVeryVisibleColour,
                                borderWidth: 1,
                                borderRadius: 2,
                            }}
                            label="Recipient Address"
                            labelStyle={{
                                marginBottom: 5,
                                marginRight: 2,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}
                            placeholder="Enter recipient address"
                            placeholderTextColor={this.props.screenProps.theme.notVeryVisibleColour}
                            inputStyle={{
                                color: this.props.screenProps.theme.primaryColour,
                                fontSize: 12,
                            }}
                            value={this.state.address}
                            onChangeText={this.handleAddressChange}
                            multiline={true}
                            numberOfLines={3}
                        />
                        {this.state.addressError ? (
                            <Text style={{
                                color: this.props.screenProps.theme.noticeColour,
                                marginLeft: 20,
                                marginBottom: 10,
                                fontSize: 12,
                            }}>
                                {this.state.addressError}
                            </Text>
                        ) : null}

                        {/* Amount Input */}
                        <Input
                            containerStyle={{
                                width: '90%',
                                marginLeft: 20,
                                marginBottom: 15,
                            }}
                            inputContainerStyle={{
                                borderColor: this.state.amountError
                                    ? this.props.screenProps.theme.noticeColour
                                    : this.props.screenProps.theme.notVeryVisibleColour,
                                borderWidth: 1,
                                borderRadius: 2,
                            }}
                            label="Amount"
                            labelStyle={{
                                marginBottom: 5,
                                marginRight: 2,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}
                            placeholder="Enter amount to send"
                            placeholderTextColor={this.props.screenProps.theme.notVeryVisibleColour}
                            inputStyle={{
                                color: this.props.screenProps.theme.primaryColour,
                                fontSize: 30,
                            }}
                            rightIcon={
                                <Text style={{
                                    fontSize: 30,
                                    marginRight: 10,
                                    color: this.props.screenProps.theme.primaryColour
                                }}>
                                    {Config.ticker}
                                </Text>
                            }
                            value={this.state.amount}
                            onChangeText={this.handleAmountChange}
                            keyboardType="numeric"
                        />
                        {this.state.amountError ? (
                            <Text style={{
                                color: this.props.screenProps.theme.noticeColour,
                                marginLeft: 20,
                                marginBottom: 10,
                                fontSize: 12,
                            }}>
                                {this.state.amountError}
                            </Text>
                        ) : null}

                        {/* Payment ID Input */}
                        <Input
                            containerStyle={{
                                width: '90%',
                                marginLeft: 20,
                                marginBottom: 15,
                            }}
                            inputContainerStyle={{
                                borderColor: this.state.paymentIDError
                                    ? this.props.screenProps.theme.noticeColour
                                    : this.props.screenProps.theme.notVeryVisibleColour,
                                borderWidth: 1,
                                borderRadius: 2,
                            }}
                            label="Payment ID (Optional)"
                            labelStyle={{
                                marginBottom: 5,
                                marginRight: 2,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                            }}
                            placeholder="Enter payment ID if required"
                            placeholderTextColor={this.props.screenProps.theme.notVeryVisibleColour}
                            inputStyle={{
                                color: this.props.screenProps.theme.primaryColour,
                                fontSize: 12,
                            }}
                            value={this.state.paymentID}
                            onChangeText={this.handlePaymentIDChange}
                            multiline={true}
                            numberOfLines={2}
                        />
                        {this.state.paymentIDError ? (
                            <Text style={{
                                color: this.props.screenProps.theme.noticeColour,
                                marginLeft: 20,
                                marginBottom: 10,
                                fontSize: 12,
                            }}>
                                {this.state.paymentIDError}
                            </Text>
                        ) : null}

                        <Hr />

                        <View style={{ marginLeft: 20, marginRight: 20, marginTop: 10 }}>
                            <Text style={{
                                fontSize: 12,
                                color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                                fontStyle: 'italic',
                            }}>
                                Note: This payment will not be saved to your contact list. Only the addresses and payment IDs you explicitly save to Recipients will appear there.
                            </Text>
                        </View>
                    </View>
                </ScrollView>

                <BottomButton
                    title="Continue"
                    onPress={this.handleSendPayment}
                    isLoading={false}
                    disabled={!this.state.continueEnabled}
                    screenProps={this.props.screenProps}
                />
            </View>
        );
    }
}
