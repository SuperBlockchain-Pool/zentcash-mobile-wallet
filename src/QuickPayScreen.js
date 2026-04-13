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
import { toastPopUp } from './Utilities';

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
            addressError: '',
            paymentIDError: '',
        };
    }

    handleAddressChange = (text) => {
        this.setState({ 
            address: text,
            addressError: ''
        });
    }

    handlePaymentIDChange = (text) => {
        this.setState({ 
            paymentID: text,
            paymentIDError: ''
        });
    }

    validateInputs = () => {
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

        // Validar Payment ID si está presente
        if (this.state.paymentID.trim()) {
            const paymentIDError = validatePaymentID(this.state.paymentID);
            if (paymentIDError) {
                errors.paymentIDError = 'Invalid Payment ID format';
                isValid = false;
            }
        }

        this.setState(errors);
        return isValid;
    }

    handleSendPayment = () => {
        if (!this.validateInputs()) {
            return;
        }

        // Crear objeto payee temporal para mantener coherencia con el flujo existente
        const tempPayee = {
            nickname: this.state.address.substring(0, 10) + '...', // Mostrar primeros 10 caracteres
            address: this.state.address,
            paymentID: this.state.paymentID || '',
        };

        // Navegar al pantalla de transferencia directamente
        this.props.navigation.navigate('Transfer', {
            payee: tempPayee,
            isQuickPay: true,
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
                            Enter the recipient's address and optional Payment ID. This address will not be saved to your contact list.
                        </Text>

                        <Hr />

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
                    screenProps={this.props.screenProps}
                />
            </View>
        );
    }
}
