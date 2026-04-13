// Copyright (C) 2021, Zent Cash Foundation
//
// Please see the included LICENSE file for more information.

import React from 'react';

import AntDesign from 'react-native-vector-icons/AntDesign';

import { HeaderButtons, HeaderButton, Item } from 'react-navigation-header-buttons';

import { StackActions } from 'react-navigation';

import { validateAddresses, validatePaymentID, WalletErrorCode } from 'turtlecoin-wallet-backend';

import {
    View, Text,
} from 'react-native';

import { Input, Button } from 'react-native-elements';

import Config from './Config';

import { Globals } from './Globals';
import { Hr, BottomButton } from './SharedComponents';
import { toAtomic, fromAtomic } from './Fee';
import { validAmount, handleURI, getArrivalTime } from './Utilities';

/* ------------------------------------------------------------------ */
/*  CrossButton  (idéntico al de TransferScreen)                        */
/* ------------------------------------------------------------------ */

const CrossIcon = passMeFurther => (
    <HeaderButton {...passMeFurther} IconComponent={AntDesign} iconSize={23} color='red'/>
);

class CrossButton extends React.Component {
    render() {
        return (
            <HeaderButtons HeaderButtonComponent={CrossIcon}>
                <Item
                    title=''
                    iconName='close'
                    onPress={() => {
                        this.props.navigation.dispatch(StackActions.popToTop());
                        this.props.navigation.navigate('Main');
                    }}
                    buttonWrapperStyle={{ marginRight: 10 }}
                />
            </HeaderButtons>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  Paso 1 – QuickPayScreen: dirección + paymentID                      */
/*  Espeja NewPayeeScreen pero sin campo nickname y sin guardar payee   */
/* ------------------------------------------------------------------ */

export class QuickPayScreen extends React.Component {
    static navigationOptions = ({ navigation, screenProps }) => ({
        title: 'Quick Pay',
        headerTitleStyle: {
            fontWeight: 'bold',
            color: screenProps.theme.primaryColour,
        },
        headerTransparent: true,
        headerTintColor: screenProps.theme.primaryColour,
        headerRight: (
            <CrossButton navigation={navigation}/>
        ),
        tabBarOptions: {
            activeBackgroundColor: screenProps.theme.backgroundColour,
            inactiveBackgroundColor: screenProps.theme.backgroundColour,
            activeTintColor: screenProps.theme.primaryColour,
            inactiveTintColor: screenProps.theme.slightlyMoreVisibleColour,
        },
    });

    constructor(props) {
        super(props);

        /* Permite volver aquí desde QuickPayAmount con los datos intactos */
        const address   = this.props.navigation.getParam('address',   '');
        const paymentID = this.props.navigation.getParam('paymentID', '');

        this.state = {
            address,
            paymentID,
            paymentIDEnabled: address.length !== Config.integratedAddressLength,
            addressError: '',
            paymentIDError: '',
            continueEnabled: false,
        };

        if (address) {
            this.checkErrors();
        }
    }

    async validAddress(address) {
        if (!address) return [false, ''];

        if (address.length === Config.integratedAddressLength) {
            await new Promise(resolve =>
                this.setState({ paymentID: '', paymentIDEnabled: false }, resolve)
            );
        } else {
            this.setState({ paymentIDEnabled: true });
        }

        const result = await validateAddresses([address], true, Config);
        if (result.errorCode !== WalletErrorCode.SUCCESS) {
            return [false, result.toString()];
        }
        return [true, ''];
    }

    validPaymentID(paymentID) {
        if (!paymentID) return [true, ''];
        const result = validatePaymentID(paymentID);
        if (result.errorCode !== WalletErrorCode.SUCCESS) {
            return [false, result.toString()];
        }
        return [true, ''];
    }

    checkErrors() {
        (async () => {
            const [addressValid,   addressError]   = await this.validAddress(this.state.address);
            const [paymentIDValid, paymentIDError] = this.validPaymentID(this.state.paymentID);

            this.setState({
                continueEnabled: addressValid && paymentIDValid,
                addressError,
                paymentIDError,
            });
        })();
    }

    render() {
        const theme = this.props.screenProps.theme;

        return (
            <View style={{ flex: 1, backgroundColor: theme.backgroundColour }}>
                <View style={{
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    flex: 1,
                    marginTop: 60,
                }}>
                    <Text style={{
                        color: theme.primaryColour,
                        fontSize: 25,
                        marginBottom: 40,
                        marginLeft: 30,
                    }}>
                        Who are you sending to?
                    </Text>

                    {/* Dirección */}
                    <Input
                        containerStyle={{ width: '90%', marginLeft: 20 }}
                        inputContainerStyle={{
                            borderColor: theme.notVeryVisibleColour,
                            borderWidth: 1,
                            borderRadius: 2,
                        }}
                        maxLength={Config.integratedAddressLength}
                        label={"Recipient's address"}
                        labelStyle={{
                            marginBottom: 5,
                            marginRight: 2,
                            color: theme.slightlyMoreVisibleColour,
                        }}
                        inputStyle={{
                            color: theme.primaryColour,
                            fontSize: 15,
                            marginLeft: 5,
                        }}
                        value={this.state.address}
                        onChangeText={(text) => {
                            this.setState({ address: text }, () => this.checkErrors());
                        }}
                        errorMessage={this.state.addressError}
                    />

                    {/* Scan QR */}
                    <View style={{ marginLeft: '63%' }}>
                        <Button
                            title='Scan QR Code'
                            onPress={() => {
                                const func = (data) => {
                                    if (data.startsWith(Config.uriPrefix)) {
                                        handleURI(data, this.props.navigation);
                                    } else {
                                        this.setState({ address: data }, () => this.checkErrors());
                                    }
                                };
                                this.props.navigation.navigate('QrScannerQuickPay', {
                                    setAddress: func,
                                });
                            }}
                            titleStyle={{
                                color: theme.primaryColour,
                                textDecorationLine: 'underline',
                            }}
                            type="clear"
                        />
                    </View>

                    {/* Payment ID */}
                    <Input
                        containerStyle={{ width: '90%', marginLeft: 20 }}
                        inputContainerStyle={{
                            borderColor: theme.notVeryVisibleColour,
                            borderWidth: 1,
                            borderRadius: 2,
                        }}
                        maxLength={64}
                        label={'Payment ID (optional)'}
                        labelStyle={{
                            marginBottom: 5,
                            marginRight: 2,
                            color: theme.slightlyMoreVisibleColour,
                        }}
                        inputStyle={{
                            color: theme.primaryColour,
                            fontSize: 15,
                            marginLeft: this.state.paymentIDEnabled ? 5 : 0,
                            backgroundColor: this.state.paymentIDEnabled
                                ? theme.backgroundColour
                                : theme.disabledColour,
                        }}
                        value={this.state.paymentID}
                        onChangeText={(text) => {
                            this.setState({ paymentID: text }, () => this.checkErrors());
                        }}
                        editable={this.state.paymentIDEnabled}
                        errorMessage={this.state.paymentIDError}
                    />

                    <Hr />

                    <View style={{ marginLeft: 20, marginRight: 20, marginTop: 10 }}>
                        <Text style={{
                            fontSize: 12,
                            color: theme.slightlyMoreVisibleColour,
                            fontStyle: 'italic',
                        }}>
                            Note: This address will not be saved to your contact list.
                        </Text>
                    </View>

                    <BottomButton
                        title="Continue"
                        onPress={() => {
                            this.props.navigation.navigate('QuickPayAmount', {
                                address:   this.state.address,
                                paymentID: this.state.paymentID,
                            });
                        }}
                        disabled={!this.state.continueEnabled}
                        screenProps={this.props.screenProps}
                    />
                </View>
            </View>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  Paso 2 – QuickPayAmountScreen: amount                               */
/*  Espeja TransferScreen exactamente (misma lógica, mismo layout)      */
/* ------------------------------------------------------------------ */

class AmountInput extends React.Component {
    render() {
        return (
            <Input
                containerStyle={{
                    width: '90%',
                    marginLeft: 20,
                    marginBottom: this.props.marginBottom || 0,
                }}
                inputContainerStyle={{
                    borderColor: this.props.screenProps.theme.notVeryVisibleColour,
                    borderWidth: 1,
                    borderRadius: 2,
                }}
                label={this.props.label}
                labelStyle={{
                    marginBottom: 5,
                    marginRight: 2,
                    color: this.props.screenProps.theme.slightlyMoreVisibleColour,
                }}
                rightIcon={
                    <Text style={{
                        fontSize: this.props.fontSize || 30,
                        marginRight: 10,
                        color: this.props.screenProps.theme.primaryColour,
                    }}>
                        {Config.ticker}
                    </Text>
                }
                keyboardType='number-pad'
                inputStyle={{
                    color: this.props.screenProps.theme.primaryColour,
                    fontSize: this.props.fontSize || 30,
                    marginLeft: 5,
                }}
                errorMessage={this.props.errorMessage}
                value={this.props.value}
                onChangeText={(text) => this.props.onChangeText(text)}
            />
        );
    }
}

export class QuickPayAmountScreen extends React.Component {
    static navigationOptions = ({ navigation, screenProps }) => ({
        title: '',
        headerTransparent: true,
        headerTintColor: screenProps.theme.primaryColour,
        headerRight: (
            <CrossButton navigation={navigation}/>
        ),
    });

    constructor(props) {
        super(props);

        this.state = {
            errMsg: '',
            continueEnabled: false,
            sendAll: false,
            amountFontSize: 30,
            unlockedBalance: 0,
            lockedBalance: 0,
            unlockedBalanceHuman: 0,
            amount: '',
            amountAtomic: 0,
        };
    }

    async componentDidMount() {
        const [unlockedBalance, lockedBalance] = await Globals.wallet.getBalance();
        this.setState({
            unlockedBalance,
            lockedBalance,
            unlockedBalanceHuman: fromAtomic(unlockedBalance),
        });
        this.interval = setInterval(() => this.tick(), 10000);
    }

    async tick() {
        const [unlockedBalance, lockedBalance] = await Globals.wallet.getBalance();
        this.setState({
            unlockedBalance,
            lockedBalance,
            unlockedBalanceHuman: fromAtomic(unlockedBalance),
        });
    }

    componentWillUnmount() {
        clearInterval(this.interval);
    }

    checkErrors(amount) {
        if (this.state.sendAll) {
            if (this.state.unlockedBalance > 1) {
                this.setState({
                    continueEnabled: true,
                    amountAtomic: this.state.unlockedBalance,
                    errMsg: '',
                });
            } else {
                this.setState({
                    continueEnabled: false,
                    errMsg: 'Not enough funds available!',
                });
            }
        } else {
            const [valid, error] = validAmount(amount, this.state.unlockedBalance);
            this.setState({
                continueEnabled: valid,
                errMsg: error,
            });
        }
    }

    render() {
        const theme     = this.props.screenProps.theme;
        const address   = this.props.navigation.getParam('address',   '');
        const paymentID = this.props.navigation.getParam('paymentID', '');

        const payee = { nickname: 'Quick Pay', address, paymentID };

        return (
            <View style={{ backgroundColor: theme.backgroundColour, flex: 1 }}>
                <View style={{
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    flex: 1,
                    marginTop: 60,
                    backgroundColor: theme.backgroundColour,
                }}>
                    <Text style={{
                        color: theme.primaryColour,
                        fontSize: 25,
                        marginBottom: 40,
                        marginLeft: 30,
                    }}>
                        How much {Config.coinName} do you want to send?
                    </Text>

                    <AmountInput
                        label='Recipient gets'
                        value={this.state.amount}
                        fontSize={this.state.amountFontSize}
                        onChangeText={(text) => {
                            this.setState({
                                amount: text,
                                amountAtomic: toAtomic(text),
                                sendAll: false,
                                amountFontSize: 30,
                            }, () => {
                                this.checkErrors(this.state.amount);
                            });
                        }}
                        errorMessage={this.state.errMsg}
                        {...this.props}
                    />

                    <View style={{ marginLeft: '70%' }}>
                        <Button
                            title="Send Max"
                            onPress={() => {
                                this.setState({
                                    sendAll: true,
                                    amount: 'Entire Balance Minus Fees',
                                    amountFontSize: 20,
                                }, () => {
                                    this.checkErrors(this.state.unlockedBalanceHuman);
                                });
                            }}
                            titleStyle={{
                                color: theme.primaryColour,
                                textDecorationLine: 'underline',
                            }}
                            type="clear"
                        />
                    </View>

                    <Text style={{
                        color: theme.primaryColour,
                        fontSize: 18,
                        marginLeft: 30,
                        marginTop: 20,
                    }}>
                        Should arrive in {getArrivalTime()}
                    </Text>

                    <BottomButton
                        title="Continue"
                        onPress={() => {
                            this.props.navigation.navigate('Confirm', {
                                payee,
                                sendAll:   this.state.sendAll,
                                amount:    this.state.amountAtomic,
                                rootRoute: 'QuickPay',
                            });
                        }}
                        disabled={!this.state.continueEnabled}
                        {...this.props}
                    />
                </View>
            </View>
        );
    }
}
